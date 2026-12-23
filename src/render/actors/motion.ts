/**
 * Plays clips on a skeleton, one per layer of bones. A cut from any pose to any
 * clip is seamless: the difference between the pose on screen and the new clip is
 * kept on top of it and eased away, so chained and interrupted actions never pop.
 */
import { AnimationMixer, Quaternion, Vector3, type AnimationAction, type AnimationClip, type Object3D } from 'three';
import { boneOf } from './clips';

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

const rest = new Quaternion();

class Joint {
  /** What the clip alone makes of the bone. */
  private readonly played: Pose;
  /** What was on screen after easing. */
  private readonly shown: Pose;
  /** From `played` to `shown` at the last cut. */
  private readonly gap: Pose;

  constructor(private readonly bone: Object3D) {
    this.played = pose(bone);
    this.shown = pose(bone);
    this.gap = pose(bone);
  }

  /** Takes off whatever was added after the mixer ran: it writes only values that change. */
  release(): void {
    copyPose(this.bone, this.played);
  }

  read(): void {
    copyPose(this.played, this.bone);
  }

  cut(): void {
    const { gap, played, shown } = this;
    gap.position.subVectors(shown.position, played.position);
    gap.quaternion.copy(played.quaternion).invert().premultiply(shown.quaternion);
    gap.scale.subVectors(shown.scale, played.scale);
  }

  show(share: number): void {
    const { bone, gap } = this;
    if (share > 0) {
      bone.position.addScaledVector(gap.position, share);
      bone.quaternion.premultiply(rest.identity().slerp(gap.quaternion, share));
      bone.scale.addScaledVector(gap.scale, share);
    }
    copyPose(this.shown, bone);
  }
}

interface Layer {
  joints: Joint[];
  actions: Map<string, AnimationAction>;
  playing: AnimationAction | null;
  /** Clip to cut to in the next update. */
  next: AnimationAction | null;
  time: number;
  /** 1 right after a cut, 0 when its trace is gone. */
  gap: number;
  fade: number;
}

export class Motion {
  private readonly mixer: AnimationMixer;
  private readonly layers: Layer[];

  /** Each entry of `layers` holds the clips for one set of bones; the sets must not overlap. */
  constructor(model: Object3D, layers: readonly (readonly AnimationClip[])[]) {
    this.mixer = new AnimationMixer(model);
    this.layers = layers.map((clips) => {
      const names = new Set(clips.flatMap((clip) => clip.tracks.map(boneOf)));
      return {
        joints: [...names].map((name) => new Joint(model.getObjectByName(name)!)),
        actions: new Map(clips.map((clip) => [clip.name, this.mixer.clipAction(clip)])),
        playing: null,
        next: null,
        time: 0,
        gap: 0,
        fade: 1,
      };
    });
  }

  has(clip: string): boolean {
    return this.layers[0].actions.has(clip);
  }

  duration(clip: string): number {
    return this.action(0, clip).getClip().duration;
  }

  /** Cuts to a clip, even if it is the one playing. The old pose eases out over `fade` seconds; 0 drops it at once, and so does the first clip. */
  play(clip: string, fade: number, layer = 0): void {
    const target = this.layers[layer];
    target.next = this.action(layer, clip);
    target.fade = target.playing ? fade : 0;
  }

  /** Point in the clip to show next, in seconds. The caller owns time, so poses follow the simulation exactly. */
  seek(time: number, layer = 0): void {
    this.layers[layer].time = time;
  }

  update(dt: number): void {
    for (const { joints } of this.layers) for (const joint of joints) joint.release();
    for (const layer of this.layers) {
      if (layer.next && layer.next !== layer.playing) {
        layer.next.play();
        layer.playing?.stop();
        layer.playing = layer.next;
      }
      if (layer.playing) layer.playing.time = layer.time;
    }
    this.mixer.update(0);
    for (const layer of this.layers) {
      const { joints } = layer;
      for (const joint of joints) joint.read();
      if (layer.next) {
        for (const joint of joints) joint.cut();
        layer.gap = 1;
        layer.next = null;
      }
      layer.gap = layer.fade > 0 ? Math.max(0, layer.gap - dt / layer.fade) : 0;
      const share = layer.gap * layer.gap * (3 - 2 * layer.gap);
      for (const joint of joints) joint.show(share);
    }
  }

  private action(layer: number, clip: string): AnimationAction {
    const found = this.layers[layer].actions.get(clip);
    if (!found) throw new Error(`No clip named "${clip}"`);
    return found;
  }
}
