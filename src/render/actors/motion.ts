/**
 * Plays clips on a skeleton, one per layer of bones. A cut from any pose to any
 * clip is seamless, and limbs carry their swing into it. There are two ways:
 *
 * - Into a loop the clip plays at once. What the pose on screen differs from it,
 *   and how fast that was changing, is kept on top and eased away.
 * - Into an action every joint goes straight to where the clip will have it when
 *   the blend is over. Playing its first moments from the wrong pose would send a
 *   sword that is already drawn back all the way round him to be drawn back again.
 *
 * A clip need not be played whole: `Part` names the stretch of it that is wanted.
 */
import { AnimationMixer, Vector3, type AnimationAction, type AnimationClip, type Object3D, type Quaternion } from 'three';
import { boneOf } from './clips';
import type { Lead } from './lead';
import { turnBy, turnFrom } from './turns';

interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}

const pose = (from: Pose): Pose => ({ position: from.position.clone(), quaternion: from.quaternion.clone(), scale: from.scale.clone() });

function copyPose(to: Pose, from: Pose): void {
  to.position.copy(from.position);
  to.quaternion.copy(from.quaternion);
  to.scale.copy(from.scale);
}

/** A stretch of a clip, in seconds. What comes before it and after it is never seen, not even as the goal of a blend. */
export interface Part {
  from: number;
  to: number;
}

/** The most that speed may add to a blend: radians and metres it would cover in that time. */
const SWING = 1.5;
const DRIFT = 0.25;
/** Beyond this many radians the shortest way round may change sides, and says nothing about speed. */
const HALF_TURN = 2.6;
/** Seconds between two looks at a clip that tell how fast it moves. */
const GLANCE = 1 / 120;

const turned = new Vector3();

/** Takes the part out of `speed` that would shoot past a goal `way` ahead. */
function hold(speed: Vector3, way: Vector3, most: number): void {
  const share = speed.dot(way) / Math.max(1e-9, way.lengthSq());
  if (share > 3) speed.addScaledVector(way, 3 - share);
  speed.clampLength(0, most);
}

class Joint {
  /** What the clip alone makes of the bone. */
  private readonly played: Pose;
  /** What was on screen in the last frame, and in the one before it. */
  private readonly shown: Pose;
  private readonly earlier: Pose;
  /** What was on screen at the last cut, and what is to be there when the blend is over. */
  private readonly from: Pose;
  private readonly goal: Pose;
  /** The way to go in this blend, the speed it starts with and the one it ends with, as ways per blend. */
  private readonly way = new Vector3();
  private readonly drift = new Vector3();
  private readonly landing = new Vector3();
  private readonly turn = new Vector3();
  private readonly swing = new Vector3();
  private readonly arrival = new Vector3();
  private readonly growth = new Vector3();

  constructor(private readonly bone: Object3D) {
    this.played = pose(bone);
    this.shown = pose(bone);
    this.earlier = pose(bone);
    this.from = pose(bone);
    this.goal = pose(bone);
  }

  /** Takes off whatever was added after the mixer ran: it writes only values that change. */
  release(): void {
    copyPose(this.bone, this.played);
  }

  read(): void {
    copyPose(this.played, this.bone);
  }

  /** Remembers what is on screen now. */
  keep(): void {
    copyPose(this.earlier, this.shown);
    copyPose(this.shown, this.bone);
  }

  /** Notes what the screen differs from a loop that is where it would have been in the last frame. */
  part(): void {
    const { drift, growth, played, shown, swing, turn, way } = this;
    way.subVectors(played.position, shown.position);
    turnFrom(played.quaternion, shown.quaternion, turn).negate();
    growth.subVectors(played.scale, shown.scale);
    drift.set(0, 0, 0);
    swing.set(0, 0, 0);
  }

  /** And how fast that changes, from where the loop would have been one frame earlier. */
  drag(blends: number): void {
    const { drift, earlier, played, swing, turn, way } = this;
    drift.subVectors(played.position, earlier.position).sub(way).multiplyScalar(blends);
    hold(drift, way, DRIFT);
    if (turn.length() > HALF_TURN) return;
    turnFrom(played.quaternion, earlier.quaternion, swing).add(turn).multiplyScalar(-blends);
    hold(swing, turn, SWING);
  }

  /** Aims for the pose the clip will have at the end of the blend. */
  aim(blends: number): void {
    const { drift, earlier, from, goal, growth, played, shown, swing, turn, way } = this;
    copyPose(from, shown);
    copyPose(goal, played);
    way.subVectors(played.position, shown.position);
    turnFrom(shown.quaternion, played.quaternion, turn);
    growth.subVectors(played.scale, shown.scale);
    drift.subVectors(shown.position, earlier.position).multiplyScalar(blends);
    hold(drift, way, DRIFT);
    turnFrom(earlier.quaternion, shown.quaternion, swing).multiplyScalar(blends);
    hold(swing, turn, SWING);
  }

  /** And for its speed there, from where it is a moment before that. */
  meet(blends: number): void {
    const { arrival, goal, landing, played } = this;
    landing.subVectors(goal.position, played.position).multiplyScalar(blends).clampLength(0, DRIFT);
    turnFrom(played.quaternion, goal.quaternion, arrival).multiplyScalar(blends).clampLength(0, 2 * SWING);
  }

  /** Lays what is left of the old pose over the loop. `u` goes from 0 to 1. */
  ease(u: number): void {
    const { bone, drift, growth, swing, turn, way } = this;
    const left = (1 - u) * (1 - u);
    const share = -left * (1 + 2 * u);
    bone.position.addScaledVector(way, share).addScaledVector(drift, left * u);
    turnBy(bone.quaternion, turned.copy(turn).multiplyScalar(share).addScaledVector(swing, left * u));
    bone.scale.addScaledVector(growth, share);
  }

  /** Puts the bone on its way to the pose it aims for. */
  reach(u: number): void {
    const { arrival, bone, drift, from, growth, landing, swing, turn, way } = this;
    const share = u * u * (3 - 2 * u);
    const start = u * (1 - u) * (1 - u);
    const end = u * u * (u - 1);
    bone.position.copy(from.position).addScaledVector(way, share).addScaledVector(drift, start).addScaledVector(landing, end);
    bone.quaternion.copy(from.quaternion);
    turnBy(bone.quaternion, turned.copy(turn).multiplyScalar(share).addScaledVector(swing, start).addScaledVector(arrival, end));
    bone.scale.copy(from.scale).addScaledVector(growth, share);
  }
}

interface Layer {
  joints: Joint[];
  /** What the bones of this layer hold and swing, if anything. */
  lead: Lead | null;
  clips: Map<string, AnimationClip>;
  /** Of those that have been played. A figure knows many clips and shows few of them. */
  actions: Map<string, AnimationAction>;
  playing: AnimationAction | null;
  /** Clip to cut to in the next update. */
  next: AnimationAction | null;
  time: number;
  /** The first and the last moment of it that may be shown. */
  from: number;
  to: number;
  /** Seconds since the last cut, and how many the blend takes. */
  age: number;
  fade: number;
  /** Seconds of the clip that pass in a second if it shows an action, 0 if it goes round. */
  pace: number;
}

export class Motion {
  private readonly mixer: AnimationMixer;
  private readonly layers: Layer[];
  private readonly loops: Layer[] = [];
  private readonly actions: Layer[] = [];
  /** Seconds between the last two frames that differed. */
  private last = 0;

  /** Each entry of `layers` holds the clips for one set of bones; the sets must not overlap. The last layer swings the `lead`. */
  constructor(model: Object3D, layers: readonly (readonly AnimationClip[])[], lead: Lead | null = null) {
    this.mixer = new AnimationMixer(model);
    this.layers = layers.map((clips, i) => {
      const names = new Set(clips.flatMap((clip) => clip.tracks.map(boneOf)));
      return {
        joints: [...names].map((name) => new Joint(model.getObjectByName(name)!)),
        lead: i === layers.length - 1 ? lead : null,
        clips: new Map(clips.map((clip) => [clip.name, clip])),
        actions: new Map(),
        playing: null,
        next: null,
        time: 0,
        from: 0,
        to: 0,
        age: 0,
        fade: 0,
        pace: 0,
      };
    });
  }

  /** Takes in clips that came later, in the same layers. The model may be in any pose, so none of them may move a bone that nothing moved before. */
  learn(layers: readonly (readonly AnimationClip[])[]): void {
    layers.forEach((clips, i) => {
      const own = this.layers[i];
      for (const clip of clips) if (!own.clips.has(clip.name)) own.clips.set(clip.name, clip);
    });
  }

  has(clip: string): boolean {
    return this.layers[0].clips.has(clip);
  }

  duration(clip: string): number {
    return this.clip(0, clip).duration;
  }

  /**
   * Cuts to a clip, even if it is the one playing. The old pose gives way within `fade` seconds; 0 drops it at once,
   * and so does the first clip. For a clip that shows an action, `pace` says how many of its seconds pass in one.
   */
  play(clip: string, fade: number, layer = 0, pace = 0, part?: Readonly<Part>): void {
    const target = this.layers[layer];
    target.next = this.action(layer, clip);
    target.from = part?.from ?? 0;
    target.to = Math.min(this.clip(layer, clip).duration, part?.to ?? Infinity);
    target.fade = target.playing ? fade : 0;
    target.pace = pace;
  }

  /** Point in the clip to show next, in seconds. The caller owns time, so poses follow the simulation exactly. */
  seek(time: number, layer = 0): void {
    this.layers[layer].time = time;
  }

  update(dt: number): void {
    const { loops, actions } = this;
    loops.length = actions.length = 0;
    for (const layer of this.layers) {
      if (!layer.next) continue;
      if (layer.fade > 0) (layer.pace === 0 ? loops : actions).push(layer);
      if (layer.next !== layer.playing) {
        layer.next.play();
        layer.playing?.stop();
        layer.playing = layer.next;
      }
      layer.next = null;
      layer.age = 0;
    }
    if (loops.length || actions.length) this.begin(loops, actions, dt);

    this.pose(0);
    for (const layer of this.layers) {
      layer.age += dt;
      if (layer.age < layer.fade) {
        const u = layer.age / layer.fade;
        for (const joint of layer.joints) layer.pace > 0 ? joint.reach(u) : joint.ease(u);
        if (layer.pace > 0) layer.lead?.reach(u);
      }
      if (dt === 0) continue;
      for (const joint of layer.joints) joint.keep();
      layer.lead?.keep();
    }
    if (dt > 0) this.last = dt;
  }

  private begin(loops: readonly Layer[], actions: readonly Layer[], dt: number): void {
    const { last } = this;
    if (loops.length > 0) {
      this.pose(-dt, loops);
      for (const { joints } of loops) for (const joint of joints) joint.part();
      if (dt > 0 && last > 0) {
        this.pose(-dt - last, loops);
        for (const { fade, joints } of loops) for (const joint of joints) joint.drag(fade / last);
      }
    }
    if (actions.length > 0) {
      this.pose(-dt, actions, 1);
      for (const { fade, joints, lead } of actions) {
        for (const joint of joints) joint.aim(last > 0 ? fade / last : 0);
        lead?.aim(last > 0 ? fade / last : 0);
      }
      this.pose(-dt - GLANCE, actions, 1);
      for (const { fade, joints, lead } of actions) {
        for (const joint of joints) joint.meet(fade / GLANCE);
        lead?.meet(fade / GLANCE);
      }
    }
  }

  /** Puts every bone where its clip has it now. Those of `some` layers go `shift` seconds and a number of blends ahead. */
  private pose(shift: number, some?: readonly Layer[], blends = 0): void {
    for (const { joints } of this.layers) for (const joint of joints) joint.release();
    for (const layer of this.layers) {
      const { fade, from, pace, playing, time, to } = layer;
      if (!playing) continue;
      const ahead = some?.includes(layer) ? (shift + blends * fade) * (pace || 1) : 0;
      playing.time = Math.min(to, Math.max(from, time + ahead));
    }
    this.mixer.update(0);
    for (const { joints } of this.layers) for (const joint of joints) joint.read();
  }

  private clip(layer: number, name: string): AnimationClip {
    const found = this.layers[layer].clips.get(name);
    if (!found) throw new Error(`No clip named "${name}"`);
    return found;
  }

  private action(layer: number, clip: string): AnimationAction {
    const { actions } = this.layers[layer];
    let found = actions.get(clip);
    if (!found) actions.set(clip, (found = this.mixer.clipAction(this.clip(layer, clip))));
    return found;
  }
}
