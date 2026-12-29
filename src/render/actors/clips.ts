/** Prepares exported clips for playback. */
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, type KeyframeTrack, type Object3D } from 'three';

type Channel = 'position' | 'quaternion' | 'scale';

export function boneOf(track: KeyframeTrack): string {
  return track.name.slice(0, track.name.lastIndexOf('.'));
}

const channelOf = (track: KeyframeTrack) => track.name.slice(track.name.lastIndexOf('.') + 1) as Channel;

/**
 * Drops tracks that only repeat the rest pose. The exporter writes every channel
 * of every bone, so this is most of them, and each would cost time in every frame.
 */
export function withoutRestTracks(clips: readonly AnimationClip[], model: Object3D): AnimationClip[] {
  return clips.map((clip) => {
    const moving = clip.tracks.filter((track) => {
      const bone = model.getObjectByName(boneOf(track));
      if (!bone) return false;
      const rest = bone[channelOf(track)].toArray();
      return track.values.some((value, i) => Math.abs(value - rest[i % rest.length]) > 1e-4);
    });
    return new AnimationClip(clip.name, clip.duration, moving);
  });
}

/**
 * The same, but what any of them moves stays in all of them. A clip without the track would leave the bone as the one before
 * it did: toes bent for a step, or a hat that fell with him.
 */
export function withoutStillTracks(clips: readonly AnimationClip[], model: Object3D): AnimationClip[] {
  const moving = new Set(withoutRestTracks(clips, model).flatMap(({ tracks }) => tracks.map(({ name }) => name)));
  return clips.map((clip) => new AnimationClip(clip.name, clip.duration, clip.tracks.filter(({ name }) => moving.has(name))));
}

/** The part of every clip that moves the chosen bones. */
export function onlyBones(clips: readonly AnimationClip[], wanted: (bone: string) => boolean): AnimationClip[] {
  return clips.map((clip) => new AnimationClip(clip.name, clip.duration, clip.tracks.filter((track) => wanted(boneOf(track)))));
}

/**
 * Rewrites a bone's rotation as if it hung from its grandparent. The upper body
 * then keeps the direction it was animated with, whatever the hips below it do.
 */
export function detachedFromParent(clips: readonly AnimationClip[], bone: Object3D): AnimationClip[] {
  const parent = bone.parent!;
  const outer = new Quaternion();
  const inner = new Quaternion();
  const previous = new Quaternion();
  return clips.map((clip) => {
    const trackOf = (o: Object3D) => clip.tracks.find((track) => track.name === `${o.name}.quaternion`);
    const outerTrack = trackOf(parent);
    const innerTrack = trackOf(bone);
    const outerAt = outerTrack?.InterpolantFactoryMethodLinear();
    const innerAt = innerTrack?.InterpolantFactoryMethodLinear();
    const times = [...new Set([0, ...(outerTrack?.times ?? []), ...(innerTrack?.times ?? [])])].sort((a, b) => a - b);
    const values = new Float32Array(times.length * 4);
    times.forEach((time, i) => {
      outer.copy(parent.quaternion);
      inner.copy(bone.quaternion);
      if (outerAt) outer.fromArray(outerAt.evaluate(time));
      if (innerAt) inner.fromArray(innerAt.evaluate(time));
      outer.multiply(inner);
      // Neighbouring keys must lie in the same half of the sphere, or playback takes the long way round.
      if (i > 0 && outer.dot(previous) < 0) outer.set(-outer.x, -outer.y, -outer.z, -outer.w);
      previous.copy(outer).toArray(values, i * 4);
    });
    const others = clip.tracks.filter((track) => track !== innerTrack);
    return new AnimationClip(clip.name, clip.duration, [...others, new QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values)]);
  });
}
